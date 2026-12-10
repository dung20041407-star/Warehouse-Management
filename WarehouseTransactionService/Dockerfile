FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

COPY ["WarehouseTransactionService.csproj", "./"]
RUN dotnet restore "WarehouseTransactionService.csproj"

COPY . .
RUN dotnet publish "WarehouseTransactionService.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS final
WORKDIR /app

ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080

COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "WarehouseTransactionService.dll"]
